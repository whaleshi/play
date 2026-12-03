"use client";
import { useCallback, useEffect, useState, type RefObject } from "react";
import type { RoomSnapshot } from "../../lib/duel/protocol";
import { loadScene, type GameEntry } from "../game/load-entry";
import { EntryTransition } from "../game/entry-transition";
import { ArenaCanvas } from "./arena-canvas";
/** Mounted once per server-selected room/round. Never reveals a partly loaded arena. */
export function BattleScene({
	room,
	snapshot,
	onReady,
}: {
	room: RoomSnapshot;
	snapshot: RefObject<RoomSnapshot | null>;
	onReady: (round: number) => void;
}) {
	const [entry, setEntry] = useState<GameEntry | null>(null),
		[revealed, setRevealed] = useState(false),
		[error, setError] = useState(false),
		[retry, setRetry] = useState(0);
	const { weather, transition, seed, round } = room;
	useEffect(() => {
		let live = true;
		loadScene({ weather, transition, seed })
			.then((next) => {
				if (live) setEntry(next);
			})
			.catch(() => {
				if (live) setError(true);
			});
		return () => {
			live = false;
		};
	}, [weather, transition, seed, retry]);
	const finish = useCallback(() => {
		setRevealed(true);
		if (round > 0) onReady(round);
	}, [round, onReady]);
	return (
		<>
			<ArenaCanvas snapshot={snapshot} world={entry?.world} />
			{!entry && (
				<div
					role="status"
					aria-label="正在进入游戏"
					className="fixed inset-0 z-50 flex items-center justify-center"
					style={{ backgroundColor: "#071218" }}
				>
					{error && (
						<div className="text-center text-sm text-[#c5d9dc]">
							<p>场景加载失败，请重试</p>
							<button
								className="mt-4 border border-[#547b88] px-5 py-2"
								onClick={() => {
									setError(false);
									setRetry((v) => v + 1);
								}}
							>
								重新加载
							</button>
						</div>
					)}
				</div>
			)}
			{entry && !revealed && (
				<EntryTransition
					effect={entry.transitionEffect}
					seed={seed}
					onComplete={finish}
				/>
			)}
		</>
	);
}
