export default async function OperatorRequestDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <section>
      <h1 className="text-3xl font-bold">Request {id}</h1>
      <p className="mt-4 text-muted-foreground">
        Placeholder operator request details and status updates.
      </p>
    </section>
  );
}
