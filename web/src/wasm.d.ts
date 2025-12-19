export {};

declare global {
  interface Window {
    Go: any;
    parseTrafficLog: (input: string) => string;
  }
}