import { useEffect, useState } from "react";

/** The system time, updated as each new second starts */
export function useCurrentSecond(): Date {
	const [time, setTime] = useState(() => new Date());

	useEffect(() => {
		let timer: number;
		const tick = () => {
			const now = new Date();
			setTime(now);
			// Re-aligned every time, so it cannot drift off the system clock
			timer = window.setTimeout(tick, 1000 - now.getMilliseconds());
		};
		tick();
		return () => window.clearTimeout(timer);
	}, []);

	return time;
}
