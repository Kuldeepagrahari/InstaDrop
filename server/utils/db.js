import mongoose from "mongoose";

const mongo = async () => {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Mongo Connected Successfully");
}

export default mongo;
