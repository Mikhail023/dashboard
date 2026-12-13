import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "./styles/app.css";
import "./styles/investments.css";
import App from "./App";
import MotionProvider from "./animation/MotionProvider";
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: string }
> {
  state = { error: "" };
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  render() {
    return this.state.error ? (
      <div className="empty">
        <h1>Не удалось открыть раздел</h1>
        <p>{this.state.error}</p>
        <button onClick={() => window.location.reload()}>
          Перезапустить интерфейс
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
ReactDOM.createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <MotionProvider>
      <App />
    </MotionProvider>
  </ErrorBoundary>,
);
