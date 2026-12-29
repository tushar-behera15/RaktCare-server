const dns = require("dns");
dns.setServers(["1.1.1.1", "8.8.8.8"]);

import mongoose from "mongoose";

const mongoUrl = "mongodb+srv://beheratushar015:Tushar456@cluster0.23sly6r.mongodb.net/blood-management?retryWrites=true&w=majority&appName=Cluster0";

if (!mongoUrl) {
    throw new Error("MONGO_URL is not defined");
}

mongoose
    .connect(mongoUrl, {
        serverSelectionTimeoutMS: 10000,
    })
    .then(() => {
        console.log("✅ Database connected");
    })
    .catch((error) => {
        console.error("❌ Database connection failed:", error);
    });