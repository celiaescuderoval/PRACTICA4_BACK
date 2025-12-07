import { ApolloServer } from "apollo-server";
import { typeDefs } from "./graphql/schema";
import { resolvers } from "./graphql/resolvers";
import { connectToMongo } from "./db/mongo";
import { getUserFromToken } from "./auth";

const start = async () => {
  await connectToMongo();

  const server = new ApolloServer({
    typeDefs,
    resolvers,
    context: async ({ req }) => {
      const authHeader = req.headers.authorization || "";

      const token = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7)
        : authHeader;

      const user = token ? await getUserFromToken(token) : null;

      return { user };
    },
  });

  const { url } = await server.listen({ port: 4003 });
  console.log(`GraphQL Project Manager funcionando en ${url}`);
};

start().catch((err) => {
  console.error("Apollo server error: ", err);
});
