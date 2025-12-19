package core

type Node struct {
	ID   string `json:"id"`
	Type string `json:"type"` // "client", "hop", "service", "gateway"
}

type Edge struct {
	From      string  `json:"from"`
	To        string  `json:"to"`
	Protocol  string  `json:"protocol"`
	LatencyMs float64 `json:"latency_ms"`
	IsSecure  bool    `json:"is_secure"`
	IsFailed  bool    `json:"is_failed"`
}

type TrafficGraph struct {
	Nodes    []Node   `json:"nodes"`
	Edges    []Edge   `json:"edges"`
	Warnings []string `json:"warnings"`
}
