<?php
    class conexion {
        static public function conectar() {
            $host = "localhost";
            $database = "reservacioneRiu";
            $username = getenv("RIU_LEGACY_SQL_USERNAME");
            $password = getenv("RIU_LEGACY_SQL_PASSWORD");
            $puerto = "1433";
            // Asegúrese de que el nombre del driver sea el correcto para su sistema.
            // Puede encontrar los drivers ODBC instalados en el "Administrador de orígenes de datos ODBC" de Windows.
            $driver = "{ODBC Driver 17 for SQL Server}"; 

            try {
                // DSN para PDO_ODBC
                $conn = new PDO("odbc:Driver=$driver;Server=$host,$puerto;Database=$database", $username, $password);
                $conn->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
                return $conn;
            } catch (PDOException $e) {
                echo "Connection failed: " . $e->getMessage();
                return null;
            }
        }

        
    }
?>  