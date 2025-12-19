package main // MUST be package main

import (
	"encoding/json"
	"explain-my-traffic/core"
	"syscall/js"
)

func parseWrapper() js.Func {

	return js.FuncOf(func(this js.Value, args []js.Value) any {
		if len(args) < 1 {
			return nil
		}

		inputLog := args[0].String()
		_ = inputLog

		graph := core.ParseTraffic(inputLog)

		marshaled, _ := json.Marshal(graph)
		return string(marshaled)
	})
}

func main() {
	// 1. Expose the function
	js.Global().Set("parseTrafficLog", parseWrapper())

	// 2. Keep the WASM channel open so the program doesn't exit
	c := make(chan struct{}, 0)
	<-c
}
