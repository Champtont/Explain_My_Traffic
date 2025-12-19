import React, { useState, useEffect } from 'react';
import { TrafficGraph } from './TrafficGraph';

interface TrafficData {
  nodes: Array<{ id: string; type: string }>;
  edges: Array<{ 
    from: string; 
    to: string; 
    protocol: string; 
    latency_ms: number; 
    is_secure: boolean; 
    is_failed: boolean
  }>;
  warnings: string[];
}

function App() {
  const [input, setInput] = useState('');
  const [graphData, setGraphData] = useState<TrafficData | null>(null);
  const [isWasmLoaded, setIsWasmLoaded] = useState(false);

  useEffect(() => {
    const go = new window.Go();
    WebAssembly.instantiateStreaming(fetch("/main.wasm"), go.importObject)
      .then((result) => {
        go.run(result.instance);
        setIsWasmLoaded(true);
      })
      .catch((err) => console.error("WASM Load Error:", err));
  }, []);

  const handleParse = () => {
    if (!isWasmLoaded) return;
    
    try {
      // Clear previous data before new parse
      setGraphData(null);
      
      const jsonResult = window.parseTrafficLog(input);
      const parsed: TrafficData = JSON.parse(jsonResult);
      setGraphData(parsed);
    } catch (err) {
      console.error("Parsing failed:", err);
    }
  };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', padding: 24, fontFamily: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif', background: '#f4f7f6', minHeight: '100vh' }}>
      <header style={{ textAlign: 'center', marginBottom: 30 }}>
        <h1 style={{ color: '#2c3e50', margin: 0 }}>Traffic Explainer</h1>
        <p style={{ color: '#7f8c8d' }}>Analyze and visualize network logs from <code>traceroute</code> or <code>curl -v</code></p>
      </header>

      <section style={{ background: '#fff', padding: 20, borderRadius: 10, boxShadow: '0 4px 6px rgba(0,0,0,0.1)', marginBottom: 20 }}>
        <textarea 
          rows={6} 
          style={{ width: '100%', padding: '12px', border: '1px solid #dcdde1', borderRadius: '5px', fontSize: '14px', boxSizing: 'border-box', fontFamily: 'monospace' }}
          placeholder="Paste log output here..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button 
          onClick={handleParse} 
          disabled={!isWasmLoaded}
          style={{ width: '100%', marginTop: '10px', padding: '12px', backgroundColor: '#3498db', color: '#fff', border: 'none', borderRadius: '5px', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}
        >
          {isWasmLoaded ? 'Analyze Traffic' : 'Initializing WASM...'}
        </button>
      </section>

      {graphData && graphData.warnings && graphData.warnings.length > 0 && (
        <div style={{ background: '#fff3cd', borderLeft: '5px solid #ffc107', padding: '15px', marginBottom: '20px', borderRadius: '4px' }}>
          <h4 style={{ margin: '0 0 10px 0', color: '#856404' }}>⚠️ Analysis Findings</h4>
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            {graphData.warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </div>
      )}

      {graphData && (
        <div style={{ background: '#fff', padding: '20px', borderRadius: '10px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
          <h3 style={{ marginTop: 0 }}>Visualization</h3>
          <TrafficGraph data={graphData} />
        </div>
      )}

      {graphData && (
        <details style={{ marginTop: '20px', cursor: 'pointer' }}>
          <summary style={{ color: '#3498db', fontWeight: 'bold' }}>View Raw JSON Data</summary>
          <pre style={{ background: '#2f3640', color: '#f5f6fa', padding: '15px', borderRadius: '5px', marginTop: '10px', overflowX: 'auto' }}>
            {JSON.stringify(graphData, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}

export default App;