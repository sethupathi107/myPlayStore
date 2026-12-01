import { DataTypes } from '@sequelize/core';

// User reviews: one per user per app, rating 1-5 plus optional text.
/** @type {import('umzug').MigrationFn<any>} */
export const up = async params => {
    const sequelize = params.context;
    const qi = sequelize.queryInterface;
    await qi.createTable('Reviews', {
        id: { type: DataTypes.UUID, allowNull: false, primaryKey: true },
        applicationId: {
            type: DataTypes.UUID,
            allowNull: false,
            references: { table: 'Applications', key: 'id' },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        userId: {
            type: DataTypes.UUID,
            allowNull: false,
            references: { table: 'Users', key: 'id' },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        rating: { type: DataTypes.INTEGER, allowNull: false },
        body: { type: DataTypes.TEXT, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false },
    });
    await qi.addIndex('Reviews', ['applicationId', 'userId'], { unique: true, name: 'reviews_app_user_unique' });
    await sequelize.query(`ALTER TABLE "Reviews" ADD CONSTRAINT reviews_rating_range CHECK (rating BETWEEN 1 AND 5)`);
};

/** @type {import('umzug').MigrationFn<any>} */
export const down = async params => {
    await params.context.queryInterface.dropTable('Reviews');
};
