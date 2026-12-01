import { DataTypes } from '@sequelize/core';

// When an app's GitHub data (stars, latest release…) was last read, so views can refresh stale ones.
/** @type {import('umzug').MigrationFn<any>} */
export const up = async params => {
    await params.context.queryInterface.addColumn('Applications', 'githubSyncedAt', { type: DataTypes.DATE, allowNull: true });
};

/** @type {import('umzug').MigrationFn<any>} */
export const down = async params => {
    await params.context.queryInterface.removeColumn('Applications', 'githubSyncedAt');
};
