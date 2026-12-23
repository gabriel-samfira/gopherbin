import { formatDistanceToNow, format } from 'date-fns';

export function timeAgo(date: string | Date): string {
	return formatDistanceToNow(new Date(date), { addSuffix: true });
}

export function formatDate(date: string | Date, formatStr: string = 'PPpp'): string {
	return format(new Date(date), formatStr);
}

/** Local-time value for an <input type="datetime-local">. */
export function toDateTimeLocal(date: string | Date): string {
	return formatDate(date, "yyyy-MM-dd'T'HH:mm");
}
