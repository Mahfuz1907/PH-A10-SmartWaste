// AI controller (Gemini) — placeholder handlers (business logic comes later).

function notImplemented(req, res) {
  return res.status(501).json({
    success: false,
    message: 'AI endpoint not implemented yet. Set GEMINI_API_KEY and implement the Gemini client.',
    endpoint: `${req.method} ${req.originalUrl}`,
  });
}

const chat = notImplemented;
const classifyWaste = notImplemented;

module.exports = { chat, classifyWaste };
