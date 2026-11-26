const path = require("path")

module.exports = {
  plugins: {
    // La config de Tailwind se busca junto a este archivo, no en la carpeta desde donde arranca el servidor
    tailwindcss: { config: path.join(__dirname, "tailwind.config.js") },
    autoprefixer: {},
  },
}
