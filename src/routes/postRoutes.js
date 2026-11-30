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

// Feed principal (Req. 7 y 8)
router.get("/", ensureAuthenticated, async (req, res, next) => {
  try {
    const followingRelations = await prisma.follow.findMany({
      where: {
        followerId: req.user.id,
        status: "ACCEPTED",
      },
      select: { followingId: true },
    });

    const authorIds = [
      req.user.id,
      ...followingRelations.map((rel) => rel.followingId),
    ];

    const posts = await prisma.post.findMany({
      where: {
        parentId: null,
        authorId: { in: authorIds },
      },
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
    });

    res.render("home", { posts, error: null });
  } catch (err) {
    next(err);
  }
});

// Crear post de texto + imagen opcional (archivo o URL) — Extra Credit 1
router.post(
  "/posts",
  ensureAuthenticated,
  upload.single("imageFile"),
  async (req, res, next) => {
    try {
      const content = (req.body.content || "").trim();
      const rawImageUrl = (req.body.imageUrl || "").trim();

      if (!content || content.length > 280) {
        return res.redirect("/");
      }

      let finalImageUrl = null;

      if (req.file) {
        finalImageUrl = await uploadBufferToCloudinary(
          req.file.buffer,
          "odin-book/posts"
        );
      } else if (isValidHttpUrl(rawImageUrl)) {
        finalImageUrl = rawImageUrl;
      }

      await prisma.post.create({
        data: {
          content,
          imageUrl: finalImageUrl,
          authorId: req.user.id,
        },
      });

      res.redirect("/");
    } catch (err) {
      next(err);
    }
  }
);

// Toggle Like (Req. 5)
router.post("/posts/:id/like", ensureAuthenticated, async (req, res, next) => {
  try {
    const postId = Number(req.params.id);
    if (Number.isNaN(postId)) return res.redirect("/");

    const existingLike = await prisma.like.findUnique({
      where: {
        userId_postId: {
          userId: req.user.id,
          postId,
        },
      },
    });

    if (existingLike) {
      await prisma.like.delete({
        where: { id: existingLike.id },
      });
    } else {
      await prisma.like.create({
        data: {
          userId: req.user.id,
          postId,
        },
      });
    }

    const backUrl = req.get("Referrer") || "/";
    res.redirect(backUrl);
  } catch (err) {
    next(err);
  }
});

// Comentar / Responder a un post (Req. 6)
router.post("/posts/:id/reply", ensureAuthenticated, async (req, res, next) => {
  try {
    const parentId = Number(req.params.id);
    const content = (req.body.content || "").trim();

    if (Number.isNaN(parentId) || !content || content.length > 280) {
      return res.redirect("/");
    }

    await prisma.post.create({
      data: {
        content,
        authorId: req.user.id,
        parentId,
      },
    });

    const backUrl = req.get("Referrer") || "/";
    res.redirect(backUrl);
  } catch (err) {
    next(err);
  }
});

module.exports = router;