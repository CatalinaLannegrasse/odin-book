const express = require("express");
const prisma = require("../lib/prisma");
const { ensureAuthenticated } = require("../middleware/auth");
const upload = require("../middleware/upload");
const { uploadBufferToCloudinary } = require("../lib/cloudinary");

const router = express.Router();

function isValidHttpUrl(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// Directorio de usuarios (Req. 11)
router.get("/users", ensureAuthenticated, async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: {
        id: { not: req.user.id },
      },
      orderBy: { displayName: "asc" },
    });

    const relations = await prisma.follow.findMany({
      where: {
        followerId: req.user.id,
      },
    });

    const followMap = new Map();
    for (const rel of relations) {
      followMap.set(rel.followingId, rel);
    }

    res.render("users", { users, followMap });
  } catch (err) {
    next(err);
  }
});

// Enviar solicitud / cancelar / dejar de seguir (Req. 3)
router.post("/users/:id/follow", ensureAuthenticated, async (req, res, next) => {
  try {
    const targetUserId = Number(req.params.id);
    if (Number.isNaN(targetUserId) || targetUserId === req.user.id) {
      return res.redirect("/users");
    }

    const existing = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: req.user.id,
          followingId: targetUserId,
        },
      },
    });

    if (existing) {
      await prisma.follow.delete({
        where: { id: existing.id },
      });
    } else {
      await prisma.follow.create({
        data: {
          followerId: req.user.id,
          followingId: targetUserId,
          status: "PENDING",
        },
      });
    }

    const backUrl = req.get("Referrer") || "/users";
    res.redirect(backUrl);
  } catch (err) {
    next(err);
  }
});

// Aceptar solicitud de seguimiento recibida
router.post(
  "/follow-requests/:id/accept",
  ensureAuthenticated,
  async (req, res, next) => {
    try {
      const requestId = Number(req.params.id);
      if (Number.isNaN(requestId)) {
        return res.redirect(`/users/${req.user.username}`);
      }

      const followReq = await prisma.follow.findUnique({
        where: { id: requestId },
      });

      if (followReq && followReq.followingId === req.user.id) {
        await prisma.follow.update({
          where: { id: requestId },
          data: { status: "ACCEPTED" },
        });
      }

      const backUrl = req.get("Referrer") || `/users/${req.user.username}`;
      res.redirect(backUrl);
    } catch (err) {
      next(err);
    }
  }
);

// Rechazar solicitud de seguimiento recibida
router.post(
  "/follow-requests/:id/reject",
  ensureAuthenticated,
  async (req, res, next) => {
    try {
      const requestId = Number(req.params.id);
      if (Number.isNaN(requestId)) {
        return res.redirect(`/users/${req.user.username}`);
      }

      const followReq = await prisma.follow.findUnique({
        where: { id: requestId },
      });

      if (followReq && followReq.followingId === req.user.id) {
        await prisma.follow.delete({
          where: { id: requestId },
        });
      }

      const backUrl = req.get("Referrer") || `/users/${req.user.username}`;
      res.redirect(backUrl);
    } catch (err) {
      next(err);
    }
  }
);

// Actualizar foto de perfil y datos básicos (Extra Credit 2)
router.post(
  "/users/:username/avatar",
  ensureAuthenticated,
  upload.single("avatarFile"),
  async (req, res, next) => {
    try {
      const requestedUsername = req.params.username.toLowerCase().trim();
      if (requestedUsername !== req.user.username) {
        return res.status(403).send("Solo podés editar tu propio perfil.");
      }

      const displayName =
        (req.body.displayName || "").trim() || req.user.displayName;
      const bio = (req.body.bio || "").trim();
      const rawAvatarUrl = (req.body.avatarUrl || "").trim();

      let nextAvatarUrl = req.user.avatarUrl;

      if (req.file) {
        nextAvatarUrl = await uploadBufferToCloudinary(
          req.file.buffer,
          "odin-book/avatars"
        );
      } else if (isValidHttpUrl(rawAvatarUrl)) {
        nextAvatarUrl = rawAvatarUrl;
      }

      await prisma.user.update({
        where: { id: req.user.id },
        data: {
          displayName,
          bio: bio || null,
          avatarUrl: nextAvatarUrl,
        },
      });

      res.redirect(`/users/${req.user.username}`);
    } catch (err) {
      next(err);
    }
  }
);

// Perfil de usuario (Req. 10)
router.get("/users/:username", ensureAuthenticated, async (req, res, next) => {
  try {
    const username = req.params.username.toLowerCase().trim();

    const profileUser = await prisma.user.findUnique({
      where: { username },
      include: {
        posts: {
          where: { parentId: null },
          orderBy: { createdAt: "desc" },
          include: {
            author: true,
            likes: {
              select: { userId: true },
            },
            replies: {
              orderBy: { createdAt: "asc" },
              include: {
                author: true,
              },
            },
          },
        },
        followers: {
          where: { status: "ACCEPTED" },
        },
        following: {
          where: { status: "ACCEPTED" },
        },
      },
    });

    if (!profileUser) {
      return res.status(404).send("Usuario no encontrado");
    }

    const myRelation =
      profileUser.id === req.user.id
        ? null
        : await prisma.follow.findUnique({
            where: {
              followerId_followingId: {
                followerId: req.user.id,
                followingId: profileUser.id,
              },
            },
          });

    const pendingRequests =
      profileUser.id === req.user.id
        ? await prisma.follow.findMany({
            where: {
              followingId: req.user.id,
              status: "PENDING",
            },
            include: {
              follower: true,
            },
            orderBy: { createdAt: "desc" },
          })
        : [];

    res.render("profile", {
      profileUser,
      myRelation,
      pendingRequests,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;