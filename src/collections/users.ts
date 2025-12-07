import { getDb } from "../db/mongo";
import bcrypt from "bcryptjs";

const COLLECTION = "users"; 

export const createUser = async (username: string, email: string, password: string) => {
  const db = getDb();

  const existingUser = await db.collection(COLLECTION).findOne({
    $or: [{ email }, { username }],
  });

  if (existingUser) {
    throw new Error("Ese email o username ya está registrado");
  }

  const passwordHasheadaQueNuncaVeremosEnClaro = await bcrypt.hash(password, 10);

  const result = await db.collection(COLLECTION).insertOne({
    username,
    email,
    password: passwordHasheadaQueNuncaVeremosEnClaro,
    createdAt: new Date(),
  });

  return result.insertedId.toString();
};


export const validateUser = async (email: string, password: string) => {
  const db = getDb();
  const user = await db.collection(COLLECTION).findOne({ email });
  if (!user) {
    return null;
  }

  const laPasswordCoincide = await bcrypt.compare(password,user.password as string);
  if (!laPasswordCoincide) {
    return null;
  }

  return user;
};


export const findAllUsers = async () => {
  const db = getDb();
  return await db.collection(COLLECTION).find().toArray();
};



