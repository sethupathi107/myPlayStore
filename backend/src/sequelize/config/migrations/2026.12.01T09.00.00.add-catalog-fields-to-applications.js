import { DataTypes } from '@sequelize/core';

// Store-listing fields for catalog apps (real open-source apps loaded from
// backend/catalog). All nullable: user-published apps can leave them empty.
const COLUMNS = {
    summary: { type: DataTypes.STRING(200), allowNull: true },
    developerName: { type: DataTypes.STRING(150), allowNull: true },
    license: { type: DataTypes.STRING(60), allowNull: true },
    sourceUrl: { type: DataTypes.STRING(300), allowNull: true },
    website: { type: DataTypes.STRING(300), allowNull: true },
    version: { type: DataTypes.STRING(80), allowNull: true },
    releasedAt: { type: DataTypes.DATE, allowNull: true },
    sizeBytes: { type: DataTypes.BIGINT, allowNull: true },
    githubStars: { type: DataTypes.INTEGER, allowNull: true },
};

/** @type {import('umzug').MigrationFn<any>} */
export const up = async params => {
    const qi = params.context.queryInterface;
    for (const [name, spec] of Object.entries(COLUMNS)) {
        await qi.addColumn('Applications', name, spec);
    }
};

/** @type {import('umzug').MigrationFn<any>} */
export const down = async params => {
    const qi = params.context.queryInterface;
    for (const name of Object.keys(COLUMNS).reverse()) {
        await qi.removeColumn('Applications', name);
    }
};
