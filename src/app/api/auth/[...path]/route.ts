import { getAuth } from "@/server/auth";

type Context = { params: Promise<{ path: string[] }> };
type Method = "GET" | "POST";

const forward = (method: Method) => (request: Request, context: Context) => {
  const auth = getAuth();
  return auth ? auth.handler()[method](request, context) : new Response("Sign-in is not configured.", { status: 503 });
};

export const GET = forward("GET");
export const POST = forward("POST");
