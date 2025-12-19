package core

import (
	"regexp"
	"strconv"
	"strings"
)

func ParseTraffic(input string) TrafficGraph {
	// Clean the input: trim whitespace and unify line endings
	cleanInput := strings.TrimSpace(input)

	// 1. Detect Curl (Look for common curl -v markers)
	if strings.Contains(cleanInput, "* Trying") ||
		strings.Contains(cleanInput, "> GET") ||
		strings.Contains(cleanInput, "* Connected to") {
		return parseCurlVerbose(cleanInput)
	}

	// 2. Detect Traceroute (Look for a line starting with a number and then an IP/Host)
	// This regex looks for: Start of line -> maybe space -> digit(s) -> space -> something that isn't a space
	traceroutePattern := regexp.MustCompile(`(?m)^\s*\d+\s+[^\s]+`)
	if traceroutePattern.MatchString(cleanInput) {
		return parseTraceroute(cleanInput)
	}

	// 3. Fallback
	return TrafficGraph{
		Nodes:    []Node{{ID: "Input Error", Type: "error"}},
		Warnings: []string{"Format not recognized. Ensure your traceroute starts with hop numbers (1, 2, 3...) or your curl output includes verbose lines starting with '*' or '>'."},
	}
}

func parseTraceroute(input string) TrafficGraph {
	graph := TrafficGraph{
		Nodes: []Node{{ID: "localhost", Type: "client"}},
		Edges: []Edge{},
	}

	lines := strings.Split(input, "\n")
	lastID := "localhost"

	for _, line := range lines {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}

		// Check for timeout lines first
		if strings.Contains(line, "* * *") {
			hopID := "timeout-" + strconv.Itoa(len(graph.Nodes))
			graph.Nodes = append(graph.Nodes, Node{ID: hopID, Type: "error"})
			graph.Edges = append(graph.Edges, Edge{
				From:     lastID,
				To:       hopID,
				Protocol: "ICMP (Dropped)",
			})
			graph.Warnings = append(graph.Warnings, "Packet loss detected at hop "+strconv.Itoa(len(graph.Nodes)-1))
			lastID = hopID
			continue
		}

		// Standard hop parsing
		re := regexp.MustCompile(`^(\d+)\s+([^\s]+)\s+\(([\d\.]+)\)`)
		matches := re.FindStringSubmatch(line)
		if len(matches) > 3 {
			hopHost := matches[2]
			graph.Nodes = append(graph.Nodes, Node{ID: hopHost, Type: "hop"})
			graph.Edges = append(graph.Edges, Edge{From: lastID, To: hopHost, Protocol: "ICMP"})
			lastID = hopHost
		}
	}
	return graph
}

func parseCurlVerbose(input string) TrafficGraph {
	input = strings.ReplaceAll(input, "\r\n", "\n")
	graph := TrafficGraph{
		Nodes: []Node{{ID: "client", Type: "client"}},
		Edges: []Edge{},
	}

	lines := strings.Split(input, "\n")
	destHost := "unknown-destination"
	nodeMap := map[string]bool{"client": true}

	isSecure := false
	isFailed := false
	protocol := "TCP"

	for _, line := range lines {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}

		// 1. Capture Host (handles 'Trying 1.2.3.4...' or 'Connected to host.com...')
		if strings.Contains(line, "Trying") || strings.Contains(line, "Connected to") {
			re := regexp.MustCompile(`(?:Trying|Connected to)\s+([^\s\:]+)`)
			if m := re.FindStringSubmatch(line); len(m) > 1 {
				destHost = m[1]
				if !nodeMap[destHost] {
					graph.Nodes = append(graph.Nodes, Node{ID: destHost, Type: "service"})
					nodeMap[destHost] = true
				}
			}
		}

		// 2. Detection Logic
		lower := strings.ToLower(line)
		if strings.Contains(lower, "ssl connection") {
			isSecure = true
			protocol = "HTTPS"
		}

		// Catch ALL failure modes: Timeouts, Refusals, and Handshake Alerts
		if strings.Contains(lower, "timed out") ||
			strings.Contains(lower, "refused") ||
			strings.Contains(lower, "failed") ||
			strings.Contains(lower, "alert") ||
			strings.Contains(lower, "error:") {
			isFailed = true
			graph.Warnings = append(graph.Warnings, "Critical Error: "+line)
		}
	}

	// Safety: ensure dest node exists
	if !nodeMap[destHost] {
		graph.Nodes = append(graph.Nodes, Node{ID: destHost, Type: "service"})
	}

	graph.Edges = append(graph.Edges, Edge{
		From:     "client",
		To:       destHost,
		Protocol: protocol,
		IsSecure: isSecure,
		IsFailed: isFailed, // Pass the boolean directly
	})

	return graph
}

func (g *TrafficGraph) Analyze() {
	for _, edge := range g.Edges {
		if edge.LatencyMs > 100 {
			g.Warnings = append(g.Warnings, "High latency (>100ms) detected at "+edge.To)
		}

		if !edge.IsSecure && edge.To != "unknown-destination" {
			g.Warnings = append(g.Warnings, "SECURITY RISK: Unencrypted plaintext traffic to "+edge.To)
		}
	}

	visited := make(map[string]bool)
	for _, node := range g.Nodes {
		if node.ID != "*" && visited[node.ID] {
			g.Warnings = append(g.Warnings, "Routing loop or duplicate node detected: "+node.ID)
		}
		visited[node.ID] = true
	}
}
