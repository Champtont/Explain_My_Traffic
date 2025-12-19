# Get the location of the Go-WASM glue file
GOROOT := $(shell go env GOROOT)

build-wasm:
	# 1. Compile Go to WASM
	GOOS=js GOARCH=wasm go build -o ./web/public/main.wasm ./cmd/wasm/main.go
	# 2. Copy the syscall/js glue file so the browser can load it
	cp "$(GOROOT)/misc/wasm/wasm_exec.js" ./web/public/