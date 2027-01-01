const mongoose = require('mongoose');

let isConnected = false;

const connectDB = async () => {
    // readyState 1 === connected. In serverless, a warm instance's socket can
    // close after the previous invocation, so never trust the cached flag alone.
    if (mongoose.connection.readyState === 1) {
        isConnected = true;
        return;
    }

    try {
        await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 10000,
        });

        isConnected = true;
        console.log(`MongoDB connected: ${mongoose.connection.host || 'Atlas SRV cluster'}`);
    } catch (err) {
        isConnected = false;
        console.error(`Error connecting to MongoDB: ${err.message}`);
        throw err; // Don't exit process in serverless environment
    }
};

// Export both the function and connection state for serverless usage
connectDB.isConnected = () => isConnected && mongoose.connection.readyState === 1;

module.exports = connectDB;
