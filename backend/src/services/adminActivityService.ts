import prisma from "../config/prisma.js";

export interface LogAdminActionInput {
  adminId: string;
  action: string;
  entityType: string;
  entityId: string;
  reason?: string | undefined;
  beforeValue?: unknown;
  afterValue?: unknown;
}

export async function logAdminAction(input: LogAdminActionInput): Promise<void> {
  try {
    await prisma.adminActivityLog.create({
      data: {
        adminId: input.adminId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        reason: input.reason ?? null,
        beforeValue:
          input.beforeValue !== undefined
            ? JSON.parse(JSON.stringify(input.beforeValue))
            : undefined,
        afterValue:
          input.afterValue !== undefined
            ? JSON.parse(JSON.stringify(input.afterValue))
            : undefined,
      },
    });
  } catch (err) {
    console.error("Failed to record admin activity log:", err);
  }
}

export async function getAdminActivityLogs(query: {
  page?: number;
  limit?: number;
  entityType?: string | undefined;
  action?: string | undefined;
  adminId?: string | undefined;
}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (query.entityType && query.entityType !== "all") {
    where["entityType"] = query.entityType;
  }
  if (query.action && query.action !== "all") {
    where["action"] = { contains: query.action, mode: "insensitive" };
  }
  if (query.adminId) {
    where["adminId"] = query.adminId;
  }

  const [total, logs] = await Promise.all([
    prisma.adminActivityLog.count({ where }),
    prisma.adminActivityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
  ]);

  const adminIds = [...new Set(logs.map((l) => l.adminId))];
  const admins = adminIds.length
    ? await prisma.user.findMany({
        where: { id: { in: adminIds } },
        select: { id: true, name: true, email: true },
      })
    : [];
  const adminMap = new Map(admins.map((a) => [a.id, a]));

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    logs: logs.map((l) => ({
      ...l,
      admin: adminMap.get(l.adminId) ?? { id: l.adminId, name: "Admin", email: "" },
    })),
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}
