require("fs").readFileSync("g:/githubStore/watchMoney/src/app/stock-dashboard.tsx", "utf8").split("").forEach((c, i) => {
    const line = require("fs").readFileSync("g:/githubStore/watchMoney/src/app/stock-dashboard.tsx", "utf8").split("\n")[560];
    console.log("Line 561:", line);
});
