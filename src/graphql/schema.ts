import { gql } from "apollo-server";

export const typeDefs = gql`

  enum TaskStatus {
    PENDING
    IN_PROGRESS
    COMPLETED
  }

  enum TaskPriority {
    LOW
    MEDIUM
    HIGH
  }

  type User {
    id: ID!
    username: String!
    email: String!
    createdAt: String
  }

  type Project {
    id: ID!
    name: String!
    description: String
    startDate: String!   
    endDate: String!     
    owner: User!
    members: [User!]!
    tasks: [Task!]!
  }

  type Task {
    id: ID!
    title: String!
    project: Project!
    assignedTo: User
    status: TaskStatus!
    priority: TaskPriority!
    dueDate: String
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  input RegisterInput {
    username: String!
    email: String!
    password: String!
  }

  input LoginInput {
    email: String!
    password: String!
  }

  input CreateProjectInput {
    name: String!
    description: String
    startDate: String!   
    endDate: String!     
    memberIds: [ID!]
  }

  input UpdateProjectInput {
    name: String
    description: String
    startDate: String     
    endDate: String      
  }

  input TaskInput {
    title: String!
    assignedTo: ID
    priority: TaskPriority!
    dueDate: String
  }

  input UpdateTaskInput {
    title: String
    assignedTo: ID
    status: TaskStatus
    priority: TaskPriority
    dueDate: String
  }

  type Query {
    myProjects: [Project!]!
    projectDetails(projectId: ID!): Project
    users: [User!]!
  }

  type Mutation {
    register(input: RegisterInput!): AuthPayload!
    login(input: LoginInput!): AuthPayload!

    createProject(input: CreateProjectInput!): Project!
    updateProject(id: ID!, input: UpdateProjectInput!): Project!
    addMember(projectId: ID!, userId: ID!): Project!
    createTask(projectId: ID!, input: TaskInput!): Task!
    updateTaskStatus(taskId: ID!, status: TaskStatus!): Task!
    deleteProject(id: ID!): Boolean!
  }
`;
