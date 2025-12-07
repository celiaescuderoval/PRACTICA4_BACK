import { IResolvers } from "@graphql-tools/utils";
import { ObjectId } from "mongodb";
import { getDb } from "../db/mongo";
import { signToken } from "../auth";
import bcrypt from "bcryptjs";

export const resolvers: IResolvers = {

  Query: {
    users: async (_, __, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDb();
      const users = await db.collection("users").find().toArray();
      return users;
    },

    myProjects: async (_, __, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDb();
      const userId = new ObjectId(user._id);

      const projects = await db.collection("Projects").find({
          $or: [{ owner: userId }, { members: userId }],
        }).toArray();

      return projects;
    },

    projectDetails: async (_, { projectId }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDb();
      const project = await db.collection("Projects").findOne({
        _id: new ObjectId(projectId),
      });

      if (!project) throw new Error("Proyecto no encontrado");

      const myId = user._id.toString();
      const isMember = project.owner.toString() === myId ||(project.members ?? []).some((m: any) => m.toString() === myId);

      if (!isMember) throw new Error("No perteneces al proyecto");

      return project;
    },
  },

  Mutation: {
    register: async (_, { input }) => {
      const db = getDb();

      const exists = await db.collection("users").findOne({
        $or: [{ email: input.email }, { username: input.username }],
      });
      if (exists) throw new Error("El usuario ya existe");

      const hashed = await bcrypt.hash(input.password, 10);

      const created = await db.collection("users").insertOne({
        username: input.username,
        email: input.email,
        password: hashed,
        createdAt: new Date().toISOString(), 
      });

      const user = await db.collection("users").findOne({
        _id: created.insertedId,
      });

      if (!user) {
        throw new Error("Error creando el usuario");
      }

      return {
        token: signToken(created.insertedId.toString()),
        user, 
      };
    },

    login: async (_, { input }) => {
      const db = getDb();

      const user = await db.collection("users").findOne({
        email: input.email,
      });

      if (!user) throw new Error("Credenciales inválidas");

      const ok = await bcrypt.compare(input.password, user.password);
      if (!ok) throw new Error("Credenciales inválidas");

      return {
        token: signToken(user._id.toString()),
        user,
      };
    },


    createProject: async (_, { input }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDb();

      const start = new Date(input.startDate);
      const end = new Date(input.endDate);

      if (end <= start) {
        throw new Error("endDate debe ser posterior a startDate");
      }

      const ownerId = new ObjectId(user._id);
      const memberIds = (input.memberIds ?? []).map(
        (id: string) => new ObjectId(id)
      );

      const result = await db.collection("Projects").insertOne({
        name: input.name,
        description: input.description ?? "",
        startDate: input.startDate,
        endDate: input.endDate,
        owner: ownerId,
        members: memberIds,
      });

      const project = await db.collection("Projects").findOne({
        _id: result.insertedId,
      });

      return project;
    },

    updateProject: async (_, { id, input }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDb();
      const _id = new ObjectId(id);

      const project = await db.collection("Projects").findOne({ _id });
      if (!project) throw new Error("Proyecto no existe");

      if (project.owner.toString() !== user._id) {
        throw new Error("No autorizado");
      }

      const newStartStr = input.startDate !== undefined ? input.startDate : project.startDate;
      const newEndStr = input.endDate !== undefined ? input.endDate : project.endDate;

      const newStartDate = new Date(newStartStr);
      const newEndDate = new Date(newEndStr);

      if (newEndDate <= newStartDate) {
        throw new Error("endDate debe ser posterior a startDate");
      }

      const updateDoc: any = {};
      if (input.name !== undefined) updateDoc.name = input.name;
      if (input.description !== undefined)
        updateDoc.description = input.description;
      if (input.startDate !== undefined)
        updateDoc.startDate = input.startDate;
      if (input.endDate !== undefined) updateDoc.endDate = input.endDate;

      await db.collection("Projects").updateOne(
        { _id },
        { $set: updateDoc }
      );

      const updatedProject = await db.collection("Projects").findOne({ _id });

      if (!updatedProject) {
        throw new Error("No se pudo actualizar");
      }

      return updatedProject;
    },

    addMember: async (_, { projectId, userId }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDb();
      const _projectId = new ObjectId(projectId);

      const project = await db.collection("Projects").findOne({
        _id: _projectId,
      });

      if (!project) throw new Error("Proyecto no existe");
      if (project.owner.toString() !== user._id) {
        throw new Error("No autorizado");
      }

      await db.collection("Projects").updateOne(
        { _id: _projectId },
        { $addToSet: { members: new ObjectId(userId) } }
      );

      return db.collection("Projects").findOne({ _id: _projectId });
    },

    deleteProject: async (_, { id }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDb();
      const _id = new ObjectId(id);

      const project = await db.collection("Projects").findOne({ _id });
      if (!project) throw new Error("Proyecto no encontrado");
      if (project.owner.toString() !== user._id) {
        throw new Error("No autorizado");
      }

      await db.collection("Tasks").deleteMany({
        projectId: _id,
      });

      const deletion = await db.collection("Projects").deleteOne({ _id });

      if (deletion.deletedCount === 0) {
        throw new Error("No se pudo eliminar");
      }

      return true;
    },

    createTask: async (_, { projectId, input }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDb();
      const _projectId = new ObjectId(projectId);

      const project = await db.collection("Projects").findOne({
        _id: _projectId,
      });

      if (!project) throw new Error("Proyecto no existe");

      const myId = user._id.toString();
      const allowed =
        project.owner.toString() === myId ||
        (project.members ?? []).some((m: any) => m.toString() === myId);

      if (!allowed) throw new Error("No autorizado");

      const result = await db.collection("Tasks").insertOne({
        title: input.title,
        priority: input.priority,
        dueDate: input.dueDate ?? null, 
        assignedTo: input.assignedTo
          ? new ObjectId(input.assignedTo)
          : null,
        status: "PENDING",
        projectId: _projectId,
      });

      const task = await db.collection("Tasks").findOne({
        _id: result.insertedId,
      });

      return task;
    },

    updateTaskStatus: async (_, { taskId, status }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDb();
      const _taskId = new ObjectId(taskId);

      const task = await db.collection("Tasks").findOne({ _id: _taskId });
      if (!task) throw new Error("Tarea no encontrada");

      const project = await db.collection("Projects").findOne({
        _id: new ObjectId(task.projectId),
      });
      if (!project) throw new Error("Proyecto asociado no encontrado");

      const myId = user._id.toString();
      const allowed =
        project.owner.toString() === myId ||
        (project.members ?? []).some((m: any) => m.toString() === myId);

      if (!allowed) throw new Error("No autorizado");

      await db.collection("Tasks").updateOne(
        { _id: _taskId },
        { $set: { status } }
      );

      const updatedTask = await db.collection("Tasks").findOne({ _id: _taskId });

      if (!updatedTask) {
        throw new Error("Tarea no encontrada");
      }

      return updatedTask;
    },
  },

  User: {
    id: (parent) => parent._id?.toString() ?? parent.id,
  },

  Project: {
    id: (parent) => parent._id?.toString() ?? parent.id,

    owner: async (parent) => {
      const db = getDb();
      return db.collection("users").findOne({
        _id: new ObjectId(parent.owner),
      });
    },

    members: async (parent) => {
      const db = getDb();
      if (!parent.members || parent.members.length === 0) return [];

      return db.collection("users").find({
          _id: {
            $in: parent.members.map((id: any) => new ObjectId(id)),
          },
        }).toArray();
    },

    tasks: async (parent) => {
      const db = getDb();

      return db
        .collection("Tasks")
        .find({
          projectId: new ObjectId(parent._id),
        })
        .toArray();
    },
  },

  Task: {
    id: (parent) => parent._id?.toString() ?? parent.id,

    project: async (parent) => {
      const db = getDb();
      return db.collection("Projects").findOne({
        _id: new ObjectId(parent.projectId),
      });
    },

    assignedTo: async (parent) => {
      if (!parent.assignedTo) return null;

      const db = getDb();
      return db.collection("users").findOne({
        _id: new ObjectId(parent.assignedTo),
      });
    },
  },
};
