import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { MongoClient, ObjectId } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";

const client = new MongoClient(process.env.MONGODB_URI as string);
const db = client.db("smart-waste");

async function findUserForSession(userId: string) {
  const users = db.collection("user");
  if (ObjectId.isValid(userId)) {
    const byObjectId = await users.findOne({ _id: new ObjectId(userId) });
    if (byObjectId) return byObjectId;
  }
  return users.findOne({
    $or: [{ id: userId }, { _id: userId as unknown as ObjectId }],
  });
}

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client,
  }),

  user: {
    additionalFields: {
      role: {
        type: "string",
        // Never trust a client-supplied role (prevents self-assigning
        // admin/operator at sign-up). Roles are granted server-side only.
        input: false,
        defaultValue: "customer",
      },
      phone: {
        type: "string",
        input: true,
      },
      isActive: {
        type: "boolean",
        // Server-controlled account status; prevents clients from reactivating
        // themselves during sign-up or profile updates.
        input: false,
        defaultValue: true,
      },
    },
  },

  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await findUserForSession(session.userId);
          if (user && user.isActive === false) {
            const isOperator =
              typeof user.role === "string" &&
              user.role.toLowerCase() === "operator";
            throw new APIError("FORBIDDEN", {
              message: isOperator
                ? "Your operator account has been deactivated. Please contact an administrator."
                : "Your account has been deactivated. Please contact an administrator.",
            });
          }
          return { data: session };
        },
      },
    },
  },

  emailAndPassword: {
    enabled: true,
  },

  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },
});
