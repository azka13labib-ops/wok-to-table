import { mockMenu } from "@/data/mockMenu";
// Replace with a POS, Supabase or FastAPI catalog adapter.
export async function GET() { return Response.json(mockMenu); }
