# Odin-Book (Clon de X)

Aplicación web full-stack inspirada en **X**, construida desde cero como parte del currículum de **The Odin Project** utilizando **Express**, **EJS**, **PostgreSQL** y **Prisma**.

## Stack tecnológico

- **Backend:** Node.js, Express
- **Vistas y estilos:** EJS, CSS (`public/styles.css`)
- **Base de datos y ORM:** PostgreSQL, Prisma (`@prisma/client` y `@prisma/adapter-pg`)
- **Autenticación y sesiones:** Passport.js (`passport-local` y `passport-github2`), `express-session`, `connect-pg-simple`, `bcryptjs`
- **Imágenes:** Multer + Cloudinary (con soporte para subida de archivos y URLs externas) + avatares con Gravatar / GitHub

## Funcionalidades

- Acceso obligatorio con inicio de sesión y registro (`passport-local`), inicio de sesión con **GitHub OAuth** y **acceso como invitado** sin registro.
- Creación de posts de texto (hasta 280 caracteres) con imagen opcional (subida de archivo o URL).
- Feed principal con posts propios y de usuarios seguidos con solicitud aceptada, ordenados cronológicamente.
- Sistema de likes con toggle y respuestas encadenadas en cada post.
- Directorio de usuarios, envío y gestión de solicitudes de seguimiento (`PENDING` / `ACCEPTED`), y perfiles con edición de nombre, biografía y foto de perfil.

## Instalación en local

1. Clonar el repositorio e instalar dependencias:

```bash
git clone <url-de-tu-repo>
cd odin-book
npm install
```

2. Configurar las variables de entorno en un archivo `.env` (`DATABASE_URL`, `SESSION_SECRET`, credenciales de GitHub OAuth y Cloudinary).

3. Aplicar migraciones y generar Prisma Client:

```bash
npx prisma migrate dev
npx prisma generate
```

4. *(Opcional)* Poblar datos de prueba:

```bash
node prisma/seeds.js
```

5. Iniciar el servidor:

```bash
node src/app.js
```

Abrir `http://localhost:3000`.