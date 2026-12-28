// Cloudinary configuration (placeholder wiring).
// Loads the real SDK when installed and env vars are present; otherwise exports null
// so the server still boots during scaffolding / local development without credentials.

let cloudinary = null;

try {
  const { v2 } = require('cloudinary');

  const isConfigured = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

  if (isConfigured) {
    v2.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    cloudinary = v2;
  } else {
    console.warn('[cloudinary] Not configured — upload helpers are disabled.');
  }
} catch (error) {
  console.warn('[cloudinary] SDK unavailable:', error.message);
}

module.exports = cloudinary;
module.exports.default = cloudinary;
