import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";

const app = new Hono();
const prefix = "/make-server-5fa6eb25";

app.use("*", logger(console.log));
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization", "apikey", "x-client-info"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

const supabase = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function currentUser(c: any) {
  const token = c.req.header("Authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const { data } = await supabase().auth.getUser(token);
  return data.user ?? null;
}

async function requireUser(c: any) {
  const user = await currentUser(c);
  if (!user) return { error: c.json({ error: "Authentication required" }, 401) };
  return { user };
}

const starterModules = [
  {
    id: "math-linear-equations",
    subject: "Mathematics",
    title: "Solving Linear Equations",
    description: "Build confidence with variables, inverse operations, and real-world equations.",
    duration: "18 min",
    level: "Foundation",
    color: "violet",
    content: "An equation is a statement that two expressions are equal. To solve a linear equation, keep both sides balanced. Whatever operation you perform on one side must also be performed on the other.\n\nExample: 3x + 5 = 20. Subtract 5 from both sides to get 3x = 15. Divide both sides by 3, so x = 5.\n\nCheck your answer by substituting 5 for x in the original equation: 3(5) + 5 = 20.",
  },
  {
    id: "math-geometry",
    subject: "Mathematics",
    title: "Geometry in Everyday Life",
    description: "Explore area, perimeter, angles, and the shapes hidden in the world around us.",
    duration: "22 min",
    level: "Intermediate",
    color: "amber",
    content: "Geometry helps us describe size, position, and space. Perimeter is the distance around a shape, while area measures the surface inside it.\n\nFor a rectangle, perimeter = 2(length + width), and area = length × width.\n\nArchitects, artists, engineers, and designers use these relationships every day.",
  },
  {
    id: "science-cells",
    subject: "Science",
    title: "Inside the Living Cell",
    description: "Journey through cell structures and discover how tiny organelles sustain life.",
    duration: "16 min",
    level: "Foundation",
    color: "green",
    content: "Cells are the basic units of life. The cell membrane controls what enters and exits. The nucleus stores genetic information, and mitochondria release energy from food.\n\nPlant cells also contain chloroplasts, which capture light energy during photosynthesis, and a firm cell wall for support.",
  },
  {
    id: "science-forces",
    subject: "Science",
    title: "Forces & Motion",
    description: "Understand how pushes, pulls, gravity, and friction shape movement.",
    duration: "20 min",
    level: "Intermediate",
    color: "blue",
    content: "A force is a push or pull that can change an object's motion. Newton's second law links force, mass, and acceleration: F = ma.\n\nBalanced forces do not change motion. Unbalanced forces cause acceleration. Friction acts against movement, while gravity attracts masses toward one another.",
  },
  {
    id: "english-storytelling",
    subject: "English",
    title: "The Art of Storytelling",
    description: "Learn how character, setting, conflict, and voice create memorable stories.",
    duration: "24 min",
    level: "Intermediate",
    color: "coral",
    content: "Strong stories give readers someone to care about, a clear desire, and meaningful obstacles. Setting creates context and mood. Conflict creates momentum.\n\nAs you read, notice how the narrator's point of view changes what you know. As you write, choose specific details that reveal character instead of simply explaining.",
  },
  {
    id: "english-grammar",
    subject: "English",
    title: "Grammar That Makes Writing Clear",
    description: "Use sentence structure, punctuation, and active voice with purpose.",
    duration: "14 min",
    level: "Foundation",
    color: "rose",
    content: "A complete sentence needs a subject and a predicate. Varying sentence length creates rhythm, while punctuation helps readers understand relationships between ideas.\n\nActive voice usually makes writing direct: 'The student completed the experiment' is clearer than 'The experiment was completed by the student.'",
  },
];

app.get(`${prefix}/health`, (c) => c.json({ status: "ok" }));

app.get(`${prefix}/modules`, async (c) => {
  let modules = await kv.getByPrefix("module:");
  if (!modules.length) {
    await kv.mset(
      starterModules.map((item) => `module:${item.id}`),
      starterModules,
    );
    modules = starterModules;
  }
  return c.json({ modules });
});

app.post(`${prefix}/modules`, async (c) => {
  const auth = await requireUser(c);
  if ("error" in auth) return auth.error;
  if (auth.user.user_metadata?.role !== "teacher") {
    return c.json({ error: "Only teacher accounts can publish modules" }, 403);
  }
  const body = await c.req.json();
  if (!body.title || !body.subject || !body.content) {
    return c.json({ error: "Title, subject, and lesson content are required" }, 400);
  }
  const module = {
    id: crypto.randomUUID(),
    title: String(body.title).slice(0, 120),
    subject: String(body.subject),
    description: String(body.description || "").slice(0, 280),
    content: String(body.content).slice(0, 30000),
    duration: String(body.duration || "15 min").slice(0, 20),
    level: String(body.level || "Foundation").slice(0, 30),
    color: String(body.color || "blue"),
    createdBy: auth.user.id,
    createdAt: new Date().toISOString(),
  };
  await kv.set(`module:${module.id}`, module);
  return c.json({ module });
});

app.get(`${prefix}/learning`, async (c) => {
  const auth = await requireUser(c);
  if ("error" in auth) return auth.error;
  const records = await kv.getByPrefix(`learning:${auth.user.id}:`);
  return c.json({ records });
});

app.put(`${prefix}/learning/:moduleId`, async (c) => {
  const auth = await requireUser(c);
  if ("error" in auth) return auth.error;
  const moduleId = c.req.param("moduleId");
  const existing = (await kv.get(`learning:${auth.user.id}:${moduleId}`)) || {};
  const body = await c.req.json();
  const record = {
    ...existing,
    userId: auth.user.id,
    moduleId,
    firstOpenedAt: existing.firstOpenedAt || new Date().toISOString(),
    lastOpenedAt: new Date().toISOString(),
    progress: Math.max(0, Math.min(100, Number(body.progress ?? existing.progress ?? 10))),
    bookmarked: Boolean(body.bookmarked ?? existing.bookmarked ?? false),
    completedAt:
      Number(body.progress ?? existing.progress) >= 100
        ? existing.completedAt || new Date().toISOString()
        : null,
  };
  await kv.set(`learning:${auth.user.id}:${moduleId}`, record);
  return c.json({ record });
});

Deno.serve(app.fetch);
