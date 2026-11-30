require("dotenv/config");
const path = require("path");
const express = require("express");
const session = require("express-session");
const pgSession = require("connect-pg-simple")(session);
const passport = require("./config/passport");
const { ensureAuthenticated } = require("./middleware/auth");
const authRoutes = require("./routes/authRoutes");
const postRoutes = require("./routes/postRoutes");
const userRoutes = require("./routes/userRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "../views"));

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "../public")));

app.use(
  session({
    store: new pgSession({
      conString: process.env.DATABASE_URL,
      createTableIfMissing: true,
    }),
    secret: process.env.SESSION_SECRET || "dev_secret_change_me",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 días
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

// Hacer currentUser disponible en todas las vistas EJS
const { getUserAvatar } = require("./lib/avatar");
const { user } = require("./lib/prisma");

app.use((req, res, next) => {
  res.locals.currentUser = req.user || null;
  res.locals.getUserAvatar = getUserAvatar;
  next();
});

app.use("/", authRoutes);
app.use("/", postRoutes);
app.use("/", userRoutes);


// Ruta protegida inicial (luego será el feed del Requerimiento 8)
app.get("/", ensureAuthenticated, (req, res) => {
  res.render("home");
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});