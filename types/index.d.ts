// Augment H3's event context with the authenticated user (set by auth middleware).
declare module "h3" {
  interface H3EventContext {
    user?: {
      id: string;
      email: string;
      name: string;
      role: "owner" | "manager" | "waiter" | "kitchen";
      isActive: boolean;
      createdAt: number;
      updatedAt: number;
    };
  }
}

export {};
