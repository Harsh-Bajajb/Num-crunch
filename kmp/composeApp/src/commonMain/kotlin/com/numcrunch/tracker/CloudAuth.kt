@file:OptIn(kotlin.time.ExperimentalTime::class)

package com.numcrunch.tracker

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.encodeToString

@Serializable data class CloudUser(val id:String,val email:String,val displayName:String?=null,val createdAt:String)
@Serializable data class CloudSession(val user:CloudUser,val accessToken:String,val refreshToken:String,val accessExpiresAt:Long)
@Serializable private data class AuthRequest(val email:String,val password:String,val displayName:String?=null)
@Serializable private data class RefreshRequest(val refreshToken:String)

private val cloudJson=Json { ignoreUnknownKeys=true }

object CloudAuth {
    suspend fun restore(store:FinanceStore):CloudSession? {
        val raw=readSecureCloudSession() ?: return null
        val current=runCatching { cloudJson.decodeFromString<CloudSession>(raw) }.getOrNull() ?: run { writeSecureCloudSession(null); return null }
        return try { ensureFresh(current,store) } catch(e:Exception) { if(e.message?.contains("401")==true) null else current }
    }

    suspend fun ensureFresh(session:CloudSession,store:FinanceStore):CloudSession {
        if(session.accessExpiresAt>kotlin.time.Clock.System.now().toEpochMilliseconds()+30_000) return session
        return try {
            val refreshed=cloudJson.decodeFromString<CloudSession>(cloudRequest("/auth/refresh","POST",cloudJson.encodeToString(RefreshRequest(session.refreshToken)),null))
            accept(refreshed,store,false);refreshed
        } catch(e:Exception) {
            if(e.message?.contains("401")==true) writeSecureCloudSession(null)
            throw e
        }
    }

    suspend fun signIn(email:String,password:String,store:FinanceStore):CloudSession {
        val session=cloudJson.decodeFromString<CloudSession>(cloudRequest("/auth/login","POST",cloudJson.encodeToString(AuthRequest(email.trim(),password)),null))
        accept(session,store,false); return session
    }

    suspend fun register(name:String,email:String,password:String,store:FinanceStore):CloudSession {
        val session=cloudJson.decodeFromString<CloudSession>(cloudRequest("/auth/register","POST",cloudJson.encodeToString(AuthRequest(email.trim(),password,name.trim())),null))
        accept(session,store,true); return session
    }

    suspend fun signOut(session:CloudSession?) {
        if(session!=null) runCatching { cloudRequest("/auth/logout","POST",cloudJson.encodeToString(RefreshRequest(session.refreshToken)),session.accessToken) }
        writeSecureCloudSession(null)
    }

    private suspend fun accept(session:CloudSession,store:FinanceStore,uploadLocalData:Boolean) {
        try { store.claimCloudUser(session.user,uploadLocalData) } catch(e:Exception) {
            runCatching { cloudRequest("/auth/logout","POST",cloudJson.encodeToString(RefreshRequest(session.refreshToken)),session.accessToken) }
            throw e
        }
        writeSecureCloudSession(cloudJson.encodeToString(session))
    }
}

expect suspend fun cloudRequest(path:String,method:String,body:String?,accessToken:String?):String
expect fun readSecureCloudSession():String?
expect fun writeSecureCloudSession(value:String?)
