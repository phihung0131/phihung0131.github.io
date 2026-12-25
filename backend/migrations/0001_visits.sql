CREATE TABLE `visit_days` (
	`day` text PRIMARY KEY NOT NULL,
	`visits` integer NOT NULL,
	`views` integer NOT NULL,
	`pages` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `visit_pages` (
	`day` text NOT NULL,
	`path` text NOT NULL,
	`locale` text NOT NULL,
	`views` integer NOT NULL,
	PRIMARY KEY(`day`, `path`, `locale`)
);
