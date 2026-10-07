import os
from pathlib import Path
from urllib.parse import quote_plus

from dotenv import load_dotenv
from sqlalchemy import create_engine, MetaData, Table, select


# ---------------------------------------------------------
# Load .env from project root
# ---------------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")


# ---------------------------------------------------------
# MySQL configuration
# ---------------------------------------------------------

MYSQL_HOST = os.getenv("MYSQL_HOST", "localhost")
MYSQL_PORT = os.getenv("MYSQL_PORT", "3306")
MYSQL_DB = os.getenv("MYSQL_DB", "naribazar")
MYSQL_USER = os.getenv("MYSQL_USER", "root")
MYSQL_PASSWORD = quote_plus(
    os.getenv("MYSQL_PASSWORD", "")
)


MYSQL_URL = (
    f"mysql+pymysql://{MYSQL_USER}:{MYSQL_PASSWORD}"
    f"@{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DB}"
)


# ---------------------------------------------------------
# PostgreSQL configuration
# ---------------------------------------------------------

POSTGRES_HOST = os.getenv("DB_HOST", "localhost")
POSTGRES_PORT = os.getenv("DB_PORT", "5432")
POSTGRES_DB = os.getenv("DB_NAME", "naribazar")
POSTGRES_USER = os.getenv("DB_USER", "postgres")
POSTGRES_PASSWORD = quote_plus(
    os.getenv("DB_PASSWORD", "")
)


POSTGRES_URL = (
    f"postgresql+psycopg://{POSTGRES_USER}:{POSTGRES_PASSWORD}"
    f"@{POSTGRES_HOST}:{POSTGRES_PORT}/{POSTGRES_DB}"
)


# ---------------------------------------------------------
# Database engines
# ---------------------------------------------------------

mysql_engine = create_engine(
    MYSQL_URL,
    pool_pre_ping=True,
)

postgres_engine = create_engine(
    POSTGRES_URL,
    pool_pre_ping=True,
)


# ---------------------------------------------------------
# Table migration order
# Parent tables must come before child tables
# ---------------------------------------------------------

TABLE_ORDER = [
    "categories",
    "users",
    "providers",
    "services",
    "offers",
    "service_portfolio_images",
    "reviews",
    "enquiries",
    "favorites",
    "otp_tokens",
]


# ---------------------------------------------------------
# Migrate one table
# ---------------------------------------------------------

def migrate_table(table_name):
    print(f"\nMigrating table: {table_name}")

    mysql_metadata = MetaData()
    postgres_metadata = MetaData()

    mysql_table = Table(
        table_name,
        mysql_metadata,
        autoload_with=mysql_engine,
    )

    postgres_table = Table(
        table_name,
        postgres_metadata,
        autoload_with=postgres_engine,
    )

    # Read all rows from MySQL
    with mysql_engine.connect() as mysql_connection:
        rows = mysql_connection.execute(
            select(mysql_table)
        ).mappings().all()

    if not rows:
        print(f"No data found in {table_name}")
        return

    # Get PostgreSQL columns
    postgres_columns = {
        column.name
        for column in postgres_table.columns
    }

    clean_rows = []

    for row in rows:
        clean_row = {
            column_name: value
            for column_name, value in row.items()
            if column_name in postgres_columns
        }

        clean_rows.append(clean_row)

    # Insert rows into PostgreSQL
    with postgres_engine.begin() as postgres_connection:
        postgres_connection.execute(
            postgres_table.insert(),
            clean_rows,
        )

    print(
        f"Successfully migrated "
        f"{len(clean_rows)} row(s)"
    )


# ---------------------------------------------------------
# Main migration
# ---------------------------------------------------------

def main():
    print("=" * 60)
    print("Naaribazar MySQL -> PostgreSQL Migration")
    print("=" * 60)

    # Test MySQL connection
    print("\nTesting MySQL connection...")

    with mysql_engine.connect():
        print("MySQL connected successfully")

    # Test PostgreSQL connection
    print("\nTesting PostgreSQL connection...")

    with postgres_engine.connect():
        print("PostgreSQL connected successfully")

    # Start table migration
    for table_name in TABLE_ORDER:
        try:
            migrate_table(table_name)

        except Exception as error:
            print("\n" + "=" * 60)
            print(f"MIGRATION FAILED: {table_name}")
            print("=" * 60)

            print(error)

            print(
                "\nMigration stopped. "
                "Do not run the script again yet."
            )

            return

    print("\n" + "=" * 60)
    print("DATA MIGRATION COMPLETED")
    print("=" * 60)


if __name__ == "__main__":
    main()