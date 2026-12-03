import type { GuardThreat } from "./sword-guard";
import { drawFlyingBullet, drawFlyingRocket } from "./gunner-attack";
export function drawGuardThreat(
	ctx: CanvasRenderingContext2D,
	shot: GuardThreat,
	blockedX?: number
) {
	if (shot.kind === "beam") {
		const end = blockedX ?? (shot.direction < 0 ? 0 : 480);
		ctx.save();
		if (shot.age < 0.6) {
			ctx.setLineDash([3, 5]);
			ctx.strokeStyle = "#b46e63";
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(shot.sourceX, shot.y);
			ctx.lineTo(end, shot.y);
			ctx.stroke();
		} else {
			const left = Math.min(shot.sourceX, end),
				width = Math.abs(shot.sourceX - end);
			ctx.fillStyle = "#365c8c";
			ctx.fillRect(left, shot.y - 5, width, 10);
			ctx.fillStyle = "#78d7ef";
			ctx.fillRect(left, shot.y - 2, width, 4);
			ctx.fillStyle = "#edfcff";
			ctx.fillRect(left, shot.y - 1, width, 2);
		}
		ctx.restore();
		return;
	}
	if (shot.kind === "rocket") {
		drawFlyingRocket(ctx, { ...shot, index: 0, weapon: "launcher" });
		return;
	}
	if (shot.kind === "bullet") {
		drawFlyingBullet(ctx, { ...shot, index: 0, weapon: "pistol" });
		return;
	}
	ctx.save();
	ctx.translate(Math.round(shot.x), Math.round(shot.y));
	ctx.scale(shot.direction, 1);
	ctx.fillStyle = shot.reflected ? "#b4f3f6" : "#c8b486";
	ctx.fillRect(-16, 0, 17, 1);
	ctx.fillStyle = "#eff5ec";
	ctx.fillRect(-2, -1, 4, 3);
	ctx.fillRect(2, 0, 2, 1);
	ctx.fillStyle = shot.reflected ? "#67bada" : "#9c6d58";
	ctx.fillRect(-17, -2, 4, 2);
	ctx.fillRect(-17, 1, 4, 2);
	ctx.restore();
}
