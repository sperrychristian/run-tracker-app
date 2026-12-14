// brining postgres into this file
const postgres = require("../app-data-source");

// connecting to the shoe table and creating shoerepo
const ShoeTable = require("../entities/Shoe.entities");
const shoeRepo = postgres.manager.getRepository(ShoeTable);

// showing the stats page
async function showStats(req, res) {
  const shoes = await shoeRepo.find({
    where: { userId: req.user.id },
    order: { name: "ASC" },
  });

  res.render("stats", { allShoes: shoes });
}

module.exports = { showStats };
