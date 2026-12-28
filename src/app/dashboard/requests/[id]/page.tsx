export default async function RequestDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <section>
      <h1 className="text-3xl font-bold">Collection Request {id}</h1>
      <p className="mt-4 text-muted-foreground">
        Placeholder request details. Will load from GET /api/requests/{`{id}`}.
      </p>
    </section>
  );
}
