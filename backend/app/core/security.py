from fastapi.security import HTTPBearer

# Transport scheme for authenticated service endpoints.
service_bearer = HTTPBearer(scheme_name="ServiceBearer")
