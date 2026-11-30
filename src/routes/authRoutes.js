const express = require("express");
const passport = require("passport");
const bcrypt = require("bcryptjs");
const prisma = require("../lib/prisma");
const { forwardAuthenticated } = require("../middleware/auth");

const router = express.Router();

// Vista de login
router.get("/login", forwardAuthenticated, (req, res) => {
  res.render("login", { error: null });
});

// Procesar login local
router.post("/login", forwardAuthenticated, (req, res, next) => {
  passport.authenticate("local", (err, user, info) => {
    if (err) return next(err);
    if (!user) {
      return res.render("login", {
        error: info?.message || "Credenciales inválidas",
      });
    }
    req.logIn(user, (loginErr) => {
      if (loginErr) return next(loginErr);
      return res.redirect("/");
    });
  })(req, res, next);
});

// Vista de registro
router.get("/register", forwardAuthenticated, (req, res) => {
  res.render("register", { error: null });
});

// Procesar registro local
router.post("/register", forwardAuthenticated, async (req, res, next) => {
  try {
    const username = (req.body.username || "").toLowerCase().trim();
    const displayName = (req.body.displayName || "").trim();
    const email = (req.body.email || "").trim().toLowerCase() || null;
    const password = req.body.password || "";

    if (!username || !displayName || password.length < 6) {
      return res.render("register", {
        error:
          "Completá usuario, nombre visible y una contraseña de al menos 6 caracteres.",
      });
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ username }, ...(email ? [{ email }] : [])],
      },
    });

    if (existingUser) {
      return res.render("register", {
        error: "Ese usuario o email ya está en uso.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        username,
        displayName,
        email,
        passwordHash,
      },
    });

    req.logIn(newUser, (loginErr) => {
      if (loginErr) return next(loginErr);
      return res.redirect("/");
    });
  } catch (err) {
    next(err);
  }
});

// Autenticación con GitHub
router.get(
  "/auth/github",
  passport.authenticate("github", { scope: ["user:email"] })
);

router.get(
  "/auth/github/callback",
  passport.authenticate("github", { failureRedirect: "/login" }),
  (req, res) => {
    res.redirect("/");
  }
);

// Acceso rápido como invitado (Extra Credit 3)
router.post("/auth/guest", forwardAuthenticated, async (req, res, next) => {
  try {
    const guestUsername = "invitado";

    let guest = await prisma.user.findUnique({
      where: { username: guestUsername },
    });

    if (!guest) {
      guest = await prisma.user.create({
        data: {
          username: guestUsername,
          displayName: "Visitante Invitado",
          email: "invitado@odin-book.local",
          bio: "Cuenta de prueba para explorar Odin-Book sin registro.",
        },
      });
    }

    req.logIn(guest, (err) => {
      if (err) return next(err);
      return res.redirect("/");
    });
  } catch (err) {
    next(err);
  }
});

// Cerrar sesión
router.post("/logout", (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    res.redirect("/login");
  });
});

module.exports = router;