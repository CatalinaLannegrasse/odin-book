const passport = require("passport");
const LocalStrategy = require("passport-local").Strategy;
const GitHubStrategy = require("passport-github2").Strategy;
const bcrypt = require("bcryptjs");
const prisma = require("../lib/prisma");

// 1. Estrategia Local (username + password)
passport.use(
  new LocalStrategy(async (username, password, done) => {
    try {
      const user = await prisma.user.findUnique({
        where: { username: username.toLowerCase().trim() },
      });

      if (!user || !user.passwordHash) {
        return done(null, false, { message: "Usuario o contraseña incorrectos" });
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        return done(null, false, { message: "Usuario o contraseña incorrectos" });
      }

      return done(null, user);
    } catch (err) {
      return done(err);
    }
  })
);

// 2. Estrategia GitHub OAuth
passport.use(
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
      callbackURL: process.env.GITHUB_CALLBACK_URL,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Buscar si ya existe por githubId
        let user = await prisma.user.findUnique({
          where: { githubId: String(profile.id) },
        });

        if (!user) {
          const baseUsername = (profile.username || `gh_${profile.id}`)
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, "");

          // Verificar si el username ya está ocupado
          const existingUsername = await prisma.user.findUnique({
            where: { username: baseUsername },
          });

          const finalUsername = existingUsername
            ? `${baseUsername}_${profile.id}`
            : baseUsername;

          const email =
            profile.emails && profile.emails[0] ? profile.emails[0].value : null;

          const avatarUrl =
            profile.photos && profile.photos[0] ? profile.photos[0].value : null;

          user = await prisma.user.create({
            data: {
              githubId: String(profile.id),
              username: finalUsername,
              displayName: profile.displayName || profile.username || finalUsername,
              email,
              avatarUrl,
            },
          });
        }

        return done(null, user);
      } catch (err) {
        return done(err);
      }
    }
  )
);

// Serialización en sesión
passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await prisma.user.findUnique({ where: { id } });
    done(null, user);
  } catch (err) {
    done(err);
  }
});

module.exports = passport;