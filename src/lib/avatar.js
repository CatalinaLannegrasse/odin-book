const crypto = require("crypto");

function getGravatarUrl(email, fallbackSeed = "odin-book", size = 120) {
  const normalized = (email || fallbackSeed).trim().toLowerCase();
  const hash = crypto.createHash("md5").update(normalized).digest("hex");
  return `https://www.gravatar.com/avatar/${hash}?s=${size}&d=identicon`;
}

function getUserAvatar(user) {
  if (user && user.avatarUrl) {
    return user.avatarUrl;
  }
  return getGravatarUrl(user?.email, user?.username || "user");
}

module.exports = {
  getGravatarUrl,
  getUserAvatar,
};