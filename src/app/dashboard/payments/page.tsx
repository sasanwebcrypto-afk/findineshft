import { redirect } from "next/navigation";

export default function RemovedPaymentsPage() {
  redirect("/dashboard/orders");
}
