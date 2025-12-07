import { Db, MongoClient } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

let client: MongoClient;
let miBaseDeDatosBonita: Db;
const dbName = "dbPatata"; 


export const connectToMongo = async () => {
  try {
    const mongoUrl = process.env.MONGO_URL;

    if (!mongoUrl) {
      throw new Error("No se ha definido MONGO_URL en el archivo .env");
    }

    client = new MongoClient(mongoUrl);
    await client.connect();
    miBaseDeDatosBonita = client.db(dbName);
    console.log("Conectando al mongo");
  } catch (err) {
    console.log("Error de mongo majete: ", err);
  }
};


export const getDb = (): Db => miBaseDeDatosBonita;
