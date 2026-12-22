import raw from '../../../data/service.json';
import { dashboard, type RecordRow } from '../../../lib/metrics';

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const filters = {
    service: params.get('service') || undefined,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
    q: params.get('q') || undefined,
  };
  if (
    [filters.from, filters.to].some(
      (d) => d && !/^\d{4}-\d{2}-\d{2}$/.test(d),
    ) ||
    (filters.from && filters.to && filters.from > filters.to)
  )
    return Response.json(
      { error: 'Choose a valid date range.' },
      { status: 400 },
    );
  return Response.json(dashboard(raw as RecordRow[], filters));
}
