"use client";

// Placeholder AI chat widget. Wire to POST /api/ai/chat (server/controllers/aiController.js)
// once the Gemini integration is implemented. Rendered from the root layout.
export function ChatWidget() {
  return (
    <button
      type="button"
      className="fixed bottom-6 right-6 z-50 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg"
      aria-label="Open AI assistant (coming soon)"
    >
      AI Assistant
    </button>
  );
}

export default ChatWidget;
