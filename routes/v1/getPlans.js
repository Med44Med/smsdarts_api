import dayjs from "dayjs";
import supabase from "../../lib/supabase.js";

const PLANS_TOKENS = {
  free: 100,
  starter: 1000,
  growth: 5000,
};

/**
 * Calculate the most recent completed monthly reset date before now
 */
const calculateValidReset = (baseDate) => {
  let resetDate = dayjs(baseDate).add(1, "month").startOf("day");
  const now = dayjs();

  while (now.isAfter(resetDate)) {
    resetDate = resetDate.add(1, "month");
  }

  return resetDate.add(-1, "month").startOf("day");
};

/**
 * Check if a reset is needed and return updated plan data
 */
const checkAndResetPlan = (data, now) => {
  const isPlanExpired = now.isAfter(dayjs(data.subscription_ends_at));
  const isResetNeeded = now.isAfter(
    dayjs(data.last_subscription_reset).add(1, "month"),
  );

  // Plan expired - check for new plan or downgrade to free
  if (isPlanExpired) {
    const validReset = calculateValidReset(data.subscription_ends_at);
    const nextReset = validReset.add(1, "month").startOf("day");

    if (data.has_new_plan?.new_plan_name) {
      return {
        updatedData: {
          plan_name: data.has_new_plan.new_plan_name,
          tokens:
            data.has_new_plan.new_plan_name === "costum"
              ? data.has_new_plan.tokens
              : PLANS_TOKENS[data.has_new_plan.new_plan_name],
          subscription_ends_at: data.has_new_plan.new_subscription_ends_at,
          last_subscription_reset: validReset.toISOString(),
          has_new_plan: null, // Clear after activation
        },
        updated: true,
      };
    }

    return {
      updatedData: {
        plan_name: "free",
        tokens: PLANS_TOKENS.free,
        subscription_ends_at: nextReset.toISOString(),
        last_subscription_reset: validReset.toISOString(),
        has_new_plan: null,
      },
      updated: true,
    };
  }

  if (isResetNeeded) {
    const validReset = calculateValidReset(data.last_subscription_reset);
    const nextReset = validReset.add(1, "month").startOf("day");

    return {
      updatedData: {
        plan_name: data.plan_name,
        tokens:
          data.plan_name === "costum"
            ? data.costum_tokens
            : PLANS_TOKENS[data.plan_name],
        subscription_ends_at:
          data.plan_name === "free"
            ? nextReset.toISOString()
            : data.subscription_ends_at,
        last_subscription_reset: validReset.toISOString(),
        has_new_plan: data.has_new_plan,
      },
      updated: true,
    };
  }

  // No reset needed
  return {
    updatedData: data,
    updated: false,
  };
};

const getPlans = async (req, res) => {
  const { id } = req.params;

  if (!id) {
    return res.status(400).json({ error: "Missing plan id" });
  }

  const { data, error } = await supabase
    .from("plans")
    .select("*")
    .eq("user_id", id)
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  const now = dayjs();
  const updatedPlan = checkAndResetPlan(data, now);

  // Only update DB if changes occurred
  if (updatedPlan.updated) {
    const { updatedData } = updatedPlan;

    await supabase.from("plans").update(updatedData).eq("user_id", id);

    return res.json({ data: updatedData });
  }

  res.json({ data });
};

export default getPlans;
