const app = require("./app");
const connectDatabase = require("./config/db");
const { serverPort } = require("./secret");
const { initKeys } = require("./security/keyManager");
 
const startServer = async () => {
  await connectDatabase();
 
  try {
    await initKeys();
  } catch (error) {
    console.error("❌ Could not load the keys:", error.message);
    process.exit(1);
  }
 
  app.listen(serverPort, () => {
    console.log(`Server is running at http://localhost:${serverPort}`);
  });
};
 
startServer();
 