import dayjs from "dayjs";

export const isExpired = (date) => {
  return dayjs().isBefore(dayjs(date));
};

export const isExpiredNextMonth = (date) => {
  const nextReset = dayjs(date)
    .add(1, "month")
    .set("hour", 0)
    .set("minute", 0)
    .set("second", 0);
  const now = dayjs();
  return now.isAfter(nextReset);
};