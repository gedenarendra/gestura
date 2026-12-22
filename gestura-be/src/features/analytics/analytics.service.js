import prisma from "../../infra/prisma.js";

export async function getAnalyticsSummary(propertyId) {
  const roomFilter = { room: { property_id: propertyId } };

  const [orderAgg, inputModeGroups, umkmRows, serviceAgg] = await Promise.all([
    prisma.order.aggregate({
      where: roomFilter,
      _count: { _all: true },
      _sum: { total_amount: true },
    }),
    prisma.order.groupBy({
      by: ["input_mode"],
      where: roomFilter,
      _count: { _all: true },
    }),
    prisma.$queryRaw`
      SELECT COALESCE(SUM(oi.quantity * mi.price_idr), 0)::int AS umkm_revenue_idr
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN rooms r ON r.id = o.room_id
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      WHERE r.property_id = ${propertyId}::uuid
        AND mi.is_umkm_partner = true
    `,
    prisma.serviceRequest.aggregate({
      where: roomFilter,
      _count: { _all: true },
      _avg: { response_time_sec: true },
    }),
  ]);

  const inputModeCounts = { touch: 0, gesture: 0, voice: 0 };
  for (const row of inputModeGroups) {
    if (inputModeCounts[row.input_mode] !== undefined) {
      inputModeCounts[row.input_mode] = row._count._all;
    }
  }

  return {
    total_orders: orderAgg._count._all,
    total_revenue_idr: orderAgg._sum.total_amount || 0,
    umkm_revenue_idr: Number(umkmRows?.[0]?.umkm_revenue_idr || 0),
    input_mode_counts: inputModeCounts,
    total_service_requests: serviceAgg._count._all,
    avg_response_time_sec: Math.round(serviceAgg._avg.response_time_sec || 0),
  };
}
