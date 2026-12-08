export async function GET() {
  const query = 'up'; // start simple: shows which targets are up (1) or down (0)
  const res = await fetch(
    `http://localhost:9090/api/v1/query?query=${encodeURIComponent(query)}`
  );
  const data = await res.json();
  return Response.json(data);
}