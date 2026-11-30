const { faker } = require("@faker-js/faker");
const prisma = require("../src/lib/prisma");

function buildUsername(firstName, lastName, index) {
  const base = `${firstName}.${lastName}_${index}`
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");
  return base.slice(0, 24);
}

function buildPostContent() {
  const text = faker.lorem.sentence({ min: 4, max: 14 });
  return text.length > 280 ? text.slice(0, 277) + "..." : text;
}

async function main() {
  console.log("Empezando seed de usuarios, posts y cuenta invitado...");

  // 1. Crear o actualizar usuario invitado para demo
  const guestUser = await prisma.user.upsert({
    where: { username: "invitado" },
    update: {},
    create: {
      username: "invitado",
      displayName: "Visitante Invitado",
      email: "invitado@odin-book.local",
      bio: "Cuenta de prueba para explorar Odin-Book sin registro.",
    },
  });

  // 2. Generar usuarios falsos con Faker
  const createdUsers = [];
  const userCount = 10;

  for (let i = 0; i < userCount; i++) {
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();
    const username = buildUsername(firstName, lastName, i + 1);
    const email = `${username}@example.com`;

    const user = await prisma.user.create({
      data: {
        email,
        username,
        displayName: `${firstName} ${lastName}`,
        bio: faker.person.bio().slice(0, 150),
        avatarUrl: faker.image.avatar(),
      },
    });

    createdUsers.push(user);
  }

  // 3. Crear posts para cada usuario generado
  let totalPosts = 0;

  for (const user of createdUsers) {
    const postsForUser = faker.number.int({ min: 2, max: 5 });

    for (let j = 0; j < postsForUser; j++) {
      await prisma.post.create({
        data: {
          content: buildPostContent(),
          authorId: user.id,
        },
      });
      totalPosts++;
    }
  }

  // 4. Hacer que @invitado siga a los primeros 4 usuarios para tener feed poblado
  const usersToFollow = createdUsers.slice(0, 4);
  for (const target of usersToFollow) {
    await prisma.follow.upsert({
      where: {
        followerId_followingId: {
          followerId: guestUser.id,
          followingId: target.id,
        },
      },
      update: { status: "ACCEPTED" },
      create: {
        followerId: guestUser.id,
        followingId: target.id,
        status: "ACCEPTED",
      },
    });
  }

  console.log(
    `Listo: cuenta @${guestUser.username} configurada, ${createdUsers.length} usuarios creados y ${totalPosts} posts generados.`
  );
}

main()
  .catch((err) => {
    console.error("Error ejecutando el seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });