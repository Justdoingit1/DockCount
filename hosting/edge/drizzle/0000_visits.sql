CREATE TABLE `photos` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`content` blob NOT NULL,
	FOREIGN KEY (`owner`) REFERENCES `visits`(`key`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `by_visit` ON `photos` (`owner`);--> statement-breakpoint
CREATE TABLE `visits` (
	`key` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL,
	`revision` integer NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `expiry` ON `visits` (`expires`);